package cz.aron.core.config;

import java.util.List;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.WebSecurityConfigurerAdapter;
import org.springframework.security.web.util.matcher.IpAddressMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;

/**
 * Public (proxied) access is read-only. Writes, import endpoints and debug endpoints
 * are allowed only for trusted callers connecting directly to the backend.
 *
 * @author Lukas Jane (inQool) 02.11.2020.
 */
@Configuration
public class SecurityConfig extends WebSecurityConfigurerAdapter {

    /** Addresses (IP or CIDR) allowed to write, import and call debug endpoints. */
    @Value("${aron.security.trustedAddresses:127.0.0.1,::1}")
    private List<String> trustedAddresses;

    @Override
    protected void configure(HttpSecurity http) throws Exception {
        List<IpAddressMatcher> trusted = trustedAddresses.stream()
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .map(IpAddressMatcher::new)
                .collect(Collectors.toList());

        // Trusted = direct connection (not forwarded by the reverse proxy) from a trusted address.
        // The reverse proxy always adds X-Forwarded-For, so proxied public requests never match.
        RequestMatcher trustedCaller = request ->
                request.getHeader("X-Forwarded-For") == null
                        && trusted.stream().anyMatch(m -> m.matches(request));

        http.csrf().disable();  //or testing POST from swagger does not work

        http.authorizeRequests()
                // import pipeline, swagger, admin calls made directly against the backend
                .requestMatchers(trustedCaller).permitAll()
                // never public: SOAP, file transfer, reindex/debug
                .antMatchers("/ws/**", "/cxf/**", "/debug/**").denyAll()
                // public read access
                .antMatchers(HttpMethod.GET, "/**").permitAll()
                .antMatchers(HttpMethod.HEAD, "/**").permitAll()
                .antMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                // search endpoints that use POST only to carry query params
                .antMatchers(HttpMethod.POST,
                        "/apu/list", "/apu/listview", "/apu/listresults", "/apu/listsimple",
                        "/relation/list").permitAll()
                .antMatchers("/error").permitAll()
                // everything else (create / update / delete / upload) -> 403
                .anyRequest().denyAll();
    }
}
